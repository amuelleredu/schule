"""Live-Präsentationen bauen.
  python3 build.py handy  OUT.html                      -> gemeinsame Handy-Seite
  python3 build.py lesson DECK.html OUT.html "Titel"    -> Lehrer-Datei aus Folien (DECK = nur <section>-Folien)
"""
import sys, os
D = os.path.dirname(os.path.abspath(__file__))
rd = lambda f: open(os.path.join(D, f), encoding="utf-8").read()
cfg, libs = rd("config.html"), rd("libs.html")
if sys.argv[1] == "handy":
    out = rd("handy_src.html").replace("<!--CONFIG-->", cfg).replace("<!--LIBS-->", libs)
    open(sys.argv[2], "w", encoding="utf-8").write(out)
else:
    deck = open(sys.argv[2], encoding="utf-8").read()
    title = sys.argv[4]
    out = rd("lehrer_engine.html").replace("<!--TITLE-->", title.replace("&", "&amp;").replace("<", "&lt;")) \
        .replace("<!--LESSONCSS-->", "").replace("<!--CONFIG-->", cfg).replace("<!--LIBS-->", libs).replace("<!--DECK-->", deck)
    open(sys.argv[3], "w", encoding="utf-8").write(out)
print("ok", sys.argv[-2] if sys.argv[1] != "handy" else sys.argv[2])
