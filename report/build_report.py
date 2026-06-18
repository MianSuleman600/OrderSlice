"""
Master report builder.
Run: python h:/OrderSlice/project/OrderSlice/report/build_report.py
Produces: h:/OrderSlice/project/OrderSlice/report/OrderSlice-FYP-Final-Report.docx
"""
import sys, os

# ── inject chapter files as exec'd in order ──────────────────────────────────
REPORT_DIR = os.path.dirname(os.path.abspath(__file__))
PARTS = [
    'generate_report.py',
    'generate_ch1_ch2.py',
    'generate_ch3_ch4.py',
    'generate_ch5.py',
    'generate_ch6_ch7.py',
]

# Execute generate_report.py first to set up the shared namespace
ctx = {}
with open(os.path.join(REPORT_DIR, 'generate_report.py'), 'r', encoding='utf-8') as f:
    src = f.read()
exec(src, ctx)

# Execute remaining chapter files in the same namespace
for part in PARTS[1:]:
    path = os.path.join(REPORT_DIR, part)
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    exec(src, ctx)

# Save the final document
out_path = os.path.join(REPORT_DIR, 'OrderSlice-FYP-Final-Report.docx')
ctx['doc'].save(out_path)
print(f"\nDONE. Report saved: {out_path}")
print(f"  File size: {os.path.getsize(out_path) / 1024:.1f} KB")
