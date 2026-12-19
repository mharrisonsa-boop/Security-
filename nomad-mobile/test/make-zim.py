from libzim.writer import Creator, Item, StringProvider, Hint
class A(Item):
    def __init__(s, path, title, body):
        super().__init__(); s.p, s.t, s.b = path, title, body
    def get_path(s): return s.p
    def get_title(s): return s.t
    def get_mimetype(s): return "text/html"
    def get_contentprovider(s): return StringProvider(s.b)
    def get_hints(s): return {Hint.FRONT_ARTICLE: True}
import sys
with Creator(sys.argv[1]).config_indexing(False, "en") as c:
    c.add_item(A("Aspirin", "Aspirin", "<h1>Aspirin</h1><p>Pain relief.</p>"))
    c.add_item(A("Burn", "Burn", "<h1>Burn</h1><p>Cool with water.</p>"))
    c.set_mainpath("Aspirin")
