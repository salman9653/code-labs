export const studentClasses = [
  'Kindergarten',
  ...Array.from({ length: 12 }, (_, index) => 'Class ' + (index + 1)),
  'Other',
];
