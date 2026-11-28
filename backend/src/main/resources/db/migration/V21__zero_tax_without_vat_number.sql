update companies
set default_tax_rate = 0
where (tax_number is null or btrim(tax_number) = '')
  and default_tax_rate <> 0;
