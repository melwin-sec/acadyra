import json
import unittest
from check_inventory import HERE, ROOT, validate

class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.schema=(ROOT/"prisma/schema.prisma").read_bytes()
        self.inventory=json.loads((HERE/"source-inventory.json").read_text())
    def test_complete(self):
        self.assertEqual(validate(self.schema,self.inventory),len(self.inventory["tables"]))
    def test_schema_drift(self):
        with self.assertRaises(ValueError):
            validate(self.schema+b"\n",self.inventory)
    def test_missing_table(self):
        self.inventory["tables"].pop("users")
        with self.assertRaises(ValueError):
            validate(self.schema,self.inventory)
    def test_invalid_disposition(self):
        self.inventory["tables"]["users"]["disposition"]="discard"
        with self.assertRaises(ValueError):
            validate(self.schema,self.inventory)

if __name__=="__main__":
    unittest.main()
