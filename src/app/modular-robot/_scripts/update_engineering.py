"""Extract the public engineering status (PCB, exterior, materials, cost) from the research project.

Reads only; never writes to the research project. Leaves out the delivery postcode, unsent supplier
drafts, seller links and contact details. Run from the website root:

    python3 src/app/modular-robot/_scripts/update_engineering.py
"""
import csv, hashlib, json
from datetime import date
from pathlib import Path

R = Path('/Users/tommydoh/Projects/modular-robot')
OUT = Path(__file__).resolve().parents[1] / '_data' / 'engineering.json'
load = lambda p: json.loads((R / p).read_text())
sources = []
def src(p):
    sources.append({'path': p, 'sha256': hashlib.sha256((R / p).read_bytes()).hexdigest()})
    return p

req = load(src('engineering/ACTIVE_DESIGN_REQUIREMENTS.json'))
ver = load(src('electronics/v1.1.1/verification.json'))
drc = load(src('electronics/v1.1.1/drc.json'))
erc = load(src('electronics/v1.1.1/erc.json'))
pins = load(src('electronics/v1.1.1/sensor_pinmap.json'))
bom = list(csv.DictReader((R / src('electronics/v1.1.1/bom_prototype.csv')).open()))
elec = load(src('engineering/v1.1.0/electrical_integration_requirements.json'))
st = load(src('engineering/v1.1.1/structure_200kg.json'))
st_prev = load(src('engineering/v1.0.11/structure.json'))
parts = load(src('mechanical/v1.0.11/cad_development/manifest.json'))
covers = load(src('mechanical/v102_procurement/geometry_review.json'))
proc = load(src('engineering/v1.0.11/procurement.json'))
printing = load(src('engineering/v1.0.11/printing_estimate.json'))
decision = load(src('engineering/v1.1.2/iteration_decision.json'))
fab = sorted(p.suffix for p in (R / 'electronics/v1.1.1/fabrication_prototype').iterdir())

motor = next(c for c in proc['candidates'] if c['part'].startswith('WGM58'))
screw = next(c for c in proc['candidates'] if c['part'].startswith('HIWIN'))
counts = ver['erc_drc_unconnected_and_parity_counts']
data = {
    'checkedAt': date.today().isoformat(),
    'requirements': {
        'series': req['active_series'], 'payloadKg': req['rated_furniture_payload_kg'], 'modules': req['module_count'],
        'wardrobeMm': [round(v * 1000) for v in req['wardrobe_dimensions_m']], 'budgetKrw': req['budget_cap_delivered_krw'],
        'procurementDays': req['maximum_procurement_days'], 'status': req['status'],
    },
    'pcb': {
        'version': '1.1.1', 'kicad': ver['kicad_version'], 'boardMm': [90, 96], 'layers': 2, 'stack': 'FR4 1.6 mm · 1 oz',
        'channels': len(ver['routing']), 'nets': ver['validated_pinout_nets'], 'testPoints': sum(1 for p in pins['pins'] if p.get('test_point')),
        'maxVoltage': pins['maximum_design_signal_voltage_v'], 'maxCurrentMa': round(pins['maximum_design_signal_current_a'] * 1000),
        'erc': len(erc['sheets'][0]['violations']), 'drc': len(drc['violations']), 'unconnected': len(drc['unconnected_items']),
        'parity': len(drc['schematic_parity']), 'countsAgree': counts == [0, 0, 0, 0],
        'drills': ver['verified_drill_hit_counts'], 'loopAreaMm2': [ver['routing'][0]['pcb_loop_area_v1_1_0_mm2'], ver['routing'][0]['pcb_loop_area_v1_1_1_mm2']],
        'loopReductionPct': ver['routing'][0]['pcb_loop_area_reduction_pct'],
        'fabrication': {'gerber': sum(1 for s in fab if s.startswith('.g') and s != '.gbrjob'), 'drill': fab.count('.drl'), 'netlist': '.d356' in fab},
        'connectors': [{'ref': b['references'], 'part': f"{b['manufacturer']} {b['part_number']}".strip(), 'qty': int(b['quantity_per_board'])} for b in bom if b['scope'] == 'PCB' and b['manufacturer']],
        'status': pins['status'],
    },
    'electrical': {k: elec[k] for k in ('C1_C2', 'C3_C6', 'L1_L2', 'power', 'emergency_stop')},
    'exterior': {
        'version': '1.0.2', 'covers': len(covers), 'coverMm': covers[0]['dimensions_mm'], 'wallMm': covers[0]['wall_nominal_mm'],
        'filletMm': [covers[0]['outer_fillet_nominal_mm'], covers[0]['inner_fillet_nominal_mm']],
        'coverVolumeCm3': round(sum(c['volume_mm3'] for c in covers) / 1000, 1), 'nonmanifold': sum(c['nonmanifold_edges'] for c in covers),
        'released': any(c['release_status'] != 'NOT_RELEASED' for c in covers),
        'enclosure': [{'part': p['part'], 'qty': p['quantity'], 'mm': [round(v) for v in p['bounding_box_mm']], 'note': p['note'].split(';')[0]} for p in parts if p['part'].startswith('electronics_cover')],
    },
    'materials': {
        'parts': [{'part': p['part'], 'qty': p['quantity'], 'material': p['note'].split(',')[0].split(';')[0]} for p in parts if not p['part'].startswith('electronics_cover')],
        'yieldMpa': {'S355': round(st_prev['link_yield_strength_pa'] / 1e6), '42CrMo4': 650},
        'checks': [{'name': c['name'], 'factor': round(c['safety_factor'], 2), 'target': c['target'], 'pass': c['status'] == 'SCREEN_PASS'} for c in st['checks']],
        'peakForceN': round(st['measured_nonimpact_peak_force_n']), 'designForceN': round(st['stage_design_n']),
        'latestChange': decision['change'], 'latestFailure': decision['measured_predecessor']['failure'],
        'latestRollDeg': round(decision['measured_predecessor']['actual_roll_deg'], 1),
    },
    'cost': {
        'budgetKrw': req['budget_cap_delivered_krw'], 'quoteKrw': proc['complete_landed_quote_krw'],
        'budgetCompliance': proc['budget_compliance'], 'deliveryCompliance': proc['delivery_compliance'],
        'rfqSent': False,
        'items': [
            {'item': 'lift_motor', 'part': f"{motor['part']} · {motor['option']}", 'qty': motor['quantity'], 'listedKrw': motor['listed_four_motor_subtotal_krw'], 'basis': 'listed', 'open': len(motor['unresolved'])},
            {'item': 'ball_screw', 'part': screw['part'], 'qty': screw['quantity'], 'listedKrw': None, 'basis': 'catalog', 'open': len(screw['unresolved'])},
            {'item': 'sensor_enclosure_print', 'part': 'PETG', 'qty': 1, 'listedKrw': printing['estimated_total_krw'], 'basis': 'estimate', 'open': len(printing['limitations'])},
        ],
    },
    'sources': sources,
}
OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
print('wrote', OUT, len(sources), 'sources')
