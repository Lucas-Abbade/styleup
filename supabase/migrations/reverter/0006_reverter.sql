-- Desfaz 0006. Executar ANTES de reverter 0005.
update public.pecas
   set papel = 'superior'
 where categoria in ('moletom', 'sueter')
   and papel = 'sobreposicao';
