-- FamChat · avisos no celular. A chave secreta dos avisos fica numa tabela
-- que nenhum usuário consegue ler (sem regra de acesso); só a função "notify" lê.
create table if not exists app_secrets (name text primary key, value text not null);
alter table app_secrets enable row level security;
-- (o valor é inserido pelo Claude direto no banco, nunca vai para o código)
