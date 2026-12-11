"""J7 : l'evaluation tourne, est reproductible, et le moteur bat les baselines sur la securite."""
from app.reco.evaluation import run_all, to_markdown


def test_engine_is_safe_and_beats_both_baselines():
    results = run_all()["main"]
    engine = next(m for name, m in results.items() if name.startswith("Moteur"))
    baselines = [m for name, m in results.items() if name.startswith("Baseline")]
    assert engine.safety_violations == 0
    for b in baselines:
        assert b.safety_violations > 0
        assert engine.precision > b.precision
        assert engine.goal_hit > b.goal_hit
        assert engine.unverified <= b.unverified


def test_every_weight_setting_stays_safe():
    for m in run_all()["sensitivity"].values():
        assert m.safety_violations == 0


def test_evaluation_is_reproducible():
    assert run_all() == run_all()


def test_generated_report_matches_the_committed_file():
    """docs/EVALUATION.md doit etre regenere (python -m app.reco.evaluation --write) quand les donnees changent."""
    from pathlib import Path
    committed = Path(__file__).resolve().parents[2] / "docs" / "EVALUATION.md"
    assert committed.read_text(encoding="utf-8") == to_markdown(run_all())
