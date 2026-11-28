-- Editar venda de balcão pelo Histórico (edit_balcao_sale, 0060): itens,
-- quantidades e entrega. Estoque e total acompanham; qualquer erro desfaz
-- tudo; caixa fechado, fiado e outra loja não mexem.
begin;
select no_plan();

-- Venda V1 (dinheiro): 2 Heineken = R$ 12,00
-- Venda V2 (crédito): 1 Brahma = R$ 8,50 + taxa R$ 0,28
insert into orders (id, store_id, total, discount_amount, card_fee_amount, payment_method, address, status, channel, cash_session_id) values
  ('00000000-0000-4000-8000-0000000000e1', tests.id('loja_a'), 12.00, 0, 0,    'cash',        '{}', 'delivered', 'balcao', tests.id('caixa_a')),
  ('00000000-0000-4000-8000-0000000000e2', tests.id('loja_a'),  8.78, 0, 0.28, 'credit_card', '{}', 'delivered', 'balcao', tests.id('caixa_a'));
insert into order_items (id, order_id, product_id, name, price, quantity) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e1', 'heineken', 'Heineken Lata', 6.00, 2),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000e2', 'brahma', 'Brahma 600ml', 8.50, 1);

select tests.como(tests.id('admin_a'), tests.id('loja_a'));

-- ── Mais uma Heineken, uma Brahma nova e vira entrega ─────────
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e1',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d1","product_id":"heineken","quantity":3},
      {"product_id":"brahma","quantity":1}]',
    '{"name":"Maria","street":"Rua A","number":"10"}')->>'success',
  'true', 'edita itens e endereço');
reset role;

select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e1'), 26.50, 'total = 3 × 6,00 + 8,50');
select is((select address->>'street' from orders where id = '00000000-0000-4000-8000-0000000000e1'), 'Rua A', 'virou entrega');
select is((select stock from products where store_id = tests.id('loja_a') and id = 'heineken'), 9, 'baixou 1 Heineken');
select is((select stock from products where store_id = tests.id('loja_a') and id = 'brahma'), 4, 'baixou 1 Brahma');
select is((select price from order_items where order_id = '00000000-0000-4000-8000-0000000000e1' and product_id = 'brahma'), 8.50,
  'produto novo entra com o preço de balcão');

-- ── Estoque não dá: nada muda ────────────────────────────────
-- A lista não traz a Brahma que já estava na venda: ela volta pro estoque
-- antes da baixa (4 → 5), por isso o aviso diz "disponível: 5".
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e1',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d1","product_id":"heineken","quantity":1},
      {"product_id":"brahma","quantity":50}]', null)->>'error',
  'Estoque insuficiente para "Brahma 600ml" (disponível: 5).', 'avisa o estoque');
reset role;
select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e1'), 26.50, 'erro: total igual');
select is((select stock from products where store_id = tests.id('loja_a') and id = 'heineken'), 9, 'erro: Heineken não voltou pro estoque');
select is((select count(*)::int from order_items where order_id = '00000000-0000-4000-8000-0000000000e1'), 2, 'erro: itens iguais');

-- ── Tira a Heineken e volta pra retirada ─────────────────────
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e1',
    (select jsonb_build_array(jsonb_build_object('order_item_id', id, 'product_id', product_id, 'quantity', 1))
       from order_items where order_id = '00000000-0000-4000-8000-0000000000e1' and product_id = 'brahma'),
    '{}')->>'success',
  'true', 'remove item');
reset role;
select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e1'), 8.50, 'sobrou só a Brahma');
select is((select address from orders where id = '00000000-0000-4000-8000-0000000000e1'), '{}'::jsonb, 'voltou pra retirada');
select is((select stock from products where store_id = tests.id('loja_a') and id = 'heineken'), 12, 'as 3 Heineken voltaram');

-- ── Itens + pagamento juntos: vira dividido sobre o total novo ─
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e1',
    (select jsonb_build_array(
              jsonb_build_object('order_item_id', id, 'quantity', 1),
              jsonb_build_object('product_id', 'heineken', 'quantity', 1))
       from order_items where order_id = '00000000-0000-4000-8000-0000000000e1'),
    null,
    '[{"method":"cash","amount":10},{"method":"pix","amount":4.5}]', null)->>'success',
  'true', 'itens e pagamento dividido na mesma edição');
reset role;
select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e1'), 14.50, 'total 8,50 + 6,00');
select is((select payment_method from orders where id = '00000000-0000-4000-8000-0000000000e1'), 'misto', 'virou dividido');
select is((select count(*)::int from order_payments where order_id = '00000000-0000-4000-8000-0000000000e1'), 2, 'duas formas gravadas');

-- Pagamento que não fecha com o total novo: nada muda (nem os itens).
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e1',
    (select jsonb_agg(jsonb_build_object('order_item_id', id, 'quantity', 2))
       from order_items where order_id = '00000000-0000-4000-8000-0000000000e1'),
    null,
    '[{"method":"cash","amount":10},{"method":"pix","amount":4.5}]', null)->>'error',
  'A soma dos valores (R$ 14,50) precisa ser igual ao total da venda (R$ 29,00).', 'avisa que a soma não fecha');
reset role;
select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e1'), 14.50, 'tudo ou nada: total igual');
select is((select sum(quantity)::int from order_items where order_id = '00000000-0000-4000-8000-0000000000e1'), 2, 'tudo ou nada: itens iguais');
select is((select stock from products where store_id = tests.id('loja_a') and id = 'heineken'), 11, 'tudo ou nada: estoque igual');

-- ── Crédito mantém a mesma taxa ──────────────────────────────
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e2',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d2","product_id":"brahma","quantity":2}]', null)->>'success',
  'true', 'crédito: dobra a quantidade');
reset role;
select is((select total from orders where id = '00000000-0000-4000-8000-0000000000e2'), 17.56, 'crédito: 17,00 + mesma taxa');
select is((select card_fee_amount from orders where id = '00000000-0000-4000-8000-0000000000e2'), 0.56, 'crédito: taxa recalculada');

-- ── Travas ───────────────────────────────────────────────────
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e2', '[]', null)->>'success',
  'false', 'não deixa a venda sem itens');
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e2',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d2","product_id":"brahma","quantity":1}]',
    '{"street":"Rua A"}')->>'error',
  'Informe rua e número da entrega.', 'entrega precisa de rua e número');
reset role;

select tests.como(tests.id('admin_b'), tests.id('loja_b'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e2',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d2","product_id":"brahma","quantity":1}]', null)->>'error',
  'Sem permissão.', 'admin de outra loja não edita');
reset role;

update cash_sessions set status = 'closed' where id = tests.id('caixa_a');
select tests.como(tests.id('admin_a'), tests.id('loja_a'));
select is(
  public.edit_balcao_sale(tests.id('loja_a'), '00000000-0000-4000-8000-0000000000e2',
    '[{"order_item_id":"00000000-0000-4000-8000-0000000000d2","product_id":"brahma","quantity":1}]', null)->>'error',
  'O caixa dessa venda já foi fechado — não dá pra alterar.', 'caixa fechado não edita');
reset role;

select * from finish();
rollback;
