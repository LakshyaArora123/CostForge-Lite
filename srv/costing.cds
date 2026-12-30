using { lite } from '../db/schema';

@path: '/odata/v4/costing'
service CostingService {
  @readonly entity Parts as projection on lite.Parts;
  @readonly entity Links as projection on lite.Links;

  type Summary {
    cost : Decimal(16,2);
    profit : Decimal(16,2);
    margin : Decimal(16,2);
  }
  type Row {
    ID : String(20);
    name : String(60);
    unit : String(10);
    material : Boolean;
    before : Decimal(16,2);
    after : Decimal(16,2);
    recalculated : Boolean;
  }
  type Comparison {
    baseline : Summary;
    scenario : Summary;
    rows : many Row;
  }
  action simulate(material: String(20) not null, percent: Decimal(6,2) not null,
                  sellingPrice: Decimal(12,2) not null) returns Comparison;
}
