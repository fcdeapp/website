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
st = load(src('engineering/v1.1.5/structure_200kg.json'))
design = load(src('mechanical/v1.1.5/design_parameters.json'))
blender_dir = 'electronics/prototype-integration/blender-v1.1.5'
exterior = load(src(f'{blender_dir}/blender_verification.json'))
clearance = load(src(f'{blender_dir}/panel_clearance.json'))
proc = load(src('engineering/v1.0.11/procurement.json'))
printing = load(src('engineering/v1.0.11/printing_estimate.json'))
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
        'version': exterior['version'],
        'panels': exterior['panels'],
        'recordedPoses': exterior['recorded_poses'],
        'staticPoses': exterior['extra_static_poses'],
        'minimumProxyMm': exterior['minimum_proxy_separation_mm'],
        'panelsWithOverlap': sum(panel['overlapping_poses'] > 0 for panel in clearance['tested']),
        'pcbMountingHoles': exterior['pcb_mounting_holes_modelled'],
        'fabricationQualified': exterior['qualified_for_fabrication'],
    },
    'materials': {
        'version': st['version'],
        'linkMm': [round(2000 * design[key]) for key in ('arm_half_thickness_m', 'arm_half_depth_m')],
        'pinMm': round(1000 * design['pin_diameter_m']),
        'shaftMm': round(1000 * design['shaft_diameter_m']),
        'liftDriveCapN': design['lift_drive_cap_n'],
        'foldedHeadroomN': round(st['assumptions']['full_suspended_folded_drive_headroom_n']),
        'checks': [{'name': c['name'], 'factor': round(c['safety_factor'], 2), 'target': c['target'], 'pass': c['status'] == 'SCREEN_PASS'} for c in st['checks']],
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
