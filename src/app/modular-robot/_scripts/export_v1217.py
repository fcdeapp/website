"""Publish independently verified MuJoCo recordings of the compact cabin cycle."""
from argparse import ArgumentParser
from pathlib import Path
import sys

from export_v1216 import FASTENER_SIGNALS, publish


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("--results", type=Path)
    args = parser.parse_args()
    study = args.study.resolve()
    sys.path.insert(0, str(study.parent))
    from study1217.observe import SIGNALS
    from study1217.replay import model_of
    from study1216.obstacle import Crossing, SOURCE

    metrics = ("longitudinal_envelope_m", "cabin_depth_m", "cabin_clearance", "closed_width_m")
    publish(args.results or study/"results", "1.2.17", model_of, SIGNALS[len(FASTENER_SIGNALS):],
            Crossing, SOURCE, metric_keys=metrics)


if __name__ == "__main__":
    main()
