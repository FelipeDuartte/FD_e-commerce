-- Baixas de contas a pagar (accounts_payable_payments, 0063): cada
-- pagamento fica com a própria data, mesmo pagando em mais de uma vez.
begin;
select no_plan();

insert into accounts_payable (id, store_id, description, amount, due_date) values
  ('00000000-0000-4000-8000-0000000000a1', tests.id('loja_a'), 'Fornecedor X', 1000.00, '2026-12-10');

-- 1ª baixa: R$ 500 em 10/11
update accounts_payable set amount_paid = 500, paid_at = '2026-11-10'
 where id = '00000000-0000-4000-8000-0000000000a1';
select results_eq(
  $$ select amount, paid_at from accounts_payable_payments
      where bill_id = '00000000-0000-4000-8000-0000000000a1' order by paid_at $$,
  $$ values (500.00::numeric(10,2), '2026-11-10'::date) $$,
  'primeira baixa fica em novembro');

-- 2ª baixa: mais R$ 500 em 05/12 (o PDV grava o total acumulado)
update accounts_payable set amount_paid = 1000, paid_at = '2026-12-05'
 where id = '00000000-0000-4000-8000-0000000000a1';
select results_eq(
  $$ select amount, paid_at from accounts_payable_payments
      where bill_id = '00000000-0000-4000-8000-0000000000a1' order by paid_at $$,
  $$ values (500.00::numeric(10,2), '2026-11-10'::date), (500.00::numeric(10,2), '2026-12-05'::date) $$,
  'segunda baixa fica em dezembro, a primeira continua em novembro');

-- Editar a conta (descrição) não cria baixa
update accounts_payable set description = 'Fornecedor X (boleto)'
 where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from accounts_payable_payments where bill_id = '00000000-0000-4000-8000-0000000000a1'), 2,
  'editar a conta não mexe nas baixas');

-- Só admin da loja vê
select tests.como(tests.id('admin_b'), tests.id('loja_b'));
select is((select count(*)::int from accounts_payable_payments), 0, 'outra loja não vê as baixas');
reset role;

-- Desfazer o pagamento apaga as baixas
update accounts_payable set amount_paid = null, paid_at = null
 where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from accounts_payable_payments where bill_id = '00000000-0000-4000-8000-0000000000a1'), 0,
  'desfazer apaga as baixas');

-- Registro antigo: paid_at sem amount_paid = quitada pelo valor cheio
insert into accounts_payable (id, store_id, description, amount, due_date, paid_at) values
  ('00000000-0000-4000-8000-0000000000a2', tests.id('loja_a'), 'Aluguel', 800.00, '2026-12-01', '2026-12-01');
select is((select amount from accounts_payable_payments where bill_id = '00000000-0000-4000-8000-0000000000a2'), 800.00,
  'conta quitada sem amount_paid entra pelo valor cheio');

select * from finish();
rollback;
