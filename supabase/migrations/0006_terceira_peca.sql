-- StyleUp — move moletom e suéter para o papel 'sobreposicao' (terceira peça)
--
-- IMPACTO NOS DADOS EXISTENTES
--   * Atualiza `papel` de 'superior' para 'sobreposicao' em peças já cadastradas
--     com categoria 'moletom' ou 'sueter', para que combinem por cima de
--     camisetas/camisas nos looks e apareçam na aba Terceira peça.
--   * Não altera looks históricos em `look_pecas`.
--
-- Executar depois de 0005. Pode ser executada mais de uma vez (idempotente).

update public.pecas
   set papel = 'sobreposicao'
 where categoria in ('moletom', 'sueter')
   and papel = 'superior';
