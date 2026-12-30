namespace lite;

entity Parts {
  key ID    : String(20);
      name  : String(60) not null;
      unit  : String(10) not null;
      ownCost : Decimal(12,2) not null;
}

entity Links {
  key parent : String(20);
  key child  : String(20);
      qty    : Decimal(9,3) not null;
}

//CREATE TABLE Parts (
//    ID VARCHAR(20) PRIMARY KEY,
//    name VARCHAR(60) NOT NULL,
//    unit VARCHAR(10) NOT NULL,
//    ownCost DECIMAL(12,2) NOT NULL
//);