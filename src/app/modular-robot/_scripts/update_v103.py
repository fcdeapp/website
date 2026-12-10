"""Extract publication-safe result fields; never writes to the research source."""
import json, hashlib
from pathlib import Path
root = Path('/Users/tommydoh/Projects/modular-robot')
source = root / 'simulation/results/v103/summary.json'
data = json.loads(source.read_text())
fields = ['furniture', 'status', 'mass_kg', 'elapsed_sim_s', 'peak_load_tilt_deg', 'max_load_slip_m', 'start_stage']
public = {'version': data['version'], 'date': data['date'],
 'building': [{k: row.get(k, 'source') for k in fields} for row in data['building_runs']],
 'bench': {'total': len(data['bench_runs']), 'passed': sum(r['status'] == 'DYNAMIC_BENCH_PASS' for r in data['bench_runs'])},
 'geometry': [{'furniture': r['furniture'], 'design': r['design'], 'status': r['status'], 'width_m': r['width_m']} for r in data['comparison']],
 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest()}
(Path(__file__).resolve().parent.parent / '_data/latest.json').write_text(json.dumps(public, ensure_ascii=False, indent=2)+'\n')
