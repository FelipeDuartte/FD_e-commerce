-- Taxa do crédito no balcão (change_sale_payment, 0062): a maquininha tira
-- a taxa do valor cobrado, então total = base ÷ (1 − taxa) e sobra a base
-- inteira pra loja. Sem store_config, vale a tabela padrão (8x = 10,73%).
begin;
select no_plan();

insert into orders (id, store_id, total, discount_amount, card_fee_amount, payment_method, address, status, channel, cash_session_id) values
  ('00000000-0000-4000-8000-0000000000f1', tests.id('loja_a'), 100.00, 0, 0, 'cash', '{}', 'delivered', 'balcao', tests.id('caixa_a'));
insert into order_items (order_id, product_id, name, price, quantity) values
  ('00000000-0000-4000-8000-0000000000f1', 'heineken', 'Heineken Lata', 100.00, 1);

select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.change_sale_payment(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000f1',
    '[{"method":"credit_card"}]', 8)->>'success',
  'true', 'troca dinheiro por crédito 8x');
reset role;

select is((select total from orders where id = '00000000-0000-4000-8000-0000000000f1'), 112.02,
  'R$ 100 em 8x = 100 ÷ (1 − 0,1073)');
select is((select card_fee_amount from orders where id = '00000000-0000-4000-8000-0000000000f1'), 12.02,
  'taxa = total − base');
select ok((select round(total * (1 - 0.1073), 2) from orders where id = '00000000-0000-4000-8000-0000000000f1') >= 100.00,
  'depois da maquininha sobra a venda inteira');

-- Volta pro dinheiro: a taxa sai e o total volta pra base.
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.change_sale_payment(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000f1',
    '[{"method":"cash"}]', null)->>'new_total',
  '100.00', 'voltar pro dinheiro tira a taxa');
reset role;

select * from finish();
rollback;
