import copy
import importlib.util
import unittest
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location("products", "tools/build-products.py")
products = importlib.util.module_from_spec(spec)
spec.loader.exec_module(products)

class SearchProductTests(unittest.TestCase):
    def setUp(self):
        self.catalog = products.fetch()
        self.mask = next(p for p in self.catalog if p["handle"].endswith("sleeping-mask"))
        self.vip = next(p for p in self.catalog if p["handle"] == "membership")

    def test_unreleased_product_stays_in_feed_but_is_not_orderable(self):
        root = ET.fromstring(products.merchant_feed(self.catalog))
        ns = {"g": "http://base.google.com/ns/1.0"}
        items = {i.findtext("g:id", namespaces=ns): i for i in root.findall("./channel/item")}
        self.assertEqual(items[self.mask["handle"]].findtext("g:availability", namespaces=ns), "out_of_stock")
        self.assertNotIn("membership", items)
        self.assertNotIn("stars", items)
        import json
        offer = json.loads(products.jsonld(self.mask, "/p/test"))[0]["offers"]
        self.assertEqual(offer["availability"], "https://schema.org/OutOfStock")
        self.assertNotIn("availabilityStarts", offer)
        self.assertIn("September 11, 2027", products.stock_label(self.mask))

    def test_future_catalog_items_appear_in_feed_even_when_unavailable(self):
        p = dict(self.mask, handle="new-public-product", comingSoon=True, preorder=False)
        self.assertIn("new-public-product", products.merchant_feed([p]))

    def test_vip_copy_is_current_and_recurring(self):
        import json
        data = json.loads(products.jsonld(self.vip, "/p/test"))[0]
        self.assertNotIn("polls", data["description"])
        self.assertNotIn("titanium", data["description"])
        self.assertIn("every 30 days", products.price_label(self.vip))
        self.assertIn("every 30 days", products.meta_desc(self.vip))

if __name__ == "__main__":
    unittest.main()
