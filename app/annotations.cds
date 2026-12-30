using { CostingService } from '../srv/costing';
annotate CostingService.Parts with @(
  UI.HeaderInfo: { TypeName: 'Part', TypeNamePlural: 'Parts' },
  UI.SelectionFields: [ID, name],
  UI.LineItem: [
    {Value: ID, Label: 'Code'},
    {Value: name, Label: 'Part'},
    {Value: unit, Label: 'Unit'},
    {Value: ownCost, Label: 'Direct cost (INR)'}
  ]
);
