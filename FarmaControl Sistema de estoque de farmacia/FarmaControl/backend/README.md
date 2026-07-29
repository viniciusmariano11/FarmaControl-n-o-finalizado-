# Backend — FarmaControl

API REST do sistema, com autenticação JWT, controle de acesso por perfil (RBAC) e integração com banco PostgreSQL via Prisma.

## Estrutura

```
backend/
├── prisma/
│   ├── schema.prisma    # Modelos do banco de dados
│   └── migrations/      # Histórico de migrações
│
├── src/
│   ├── config/          # Variáveis de ambiente, banco, JWT, cors
│   ├── controllers/     # Recebe req/res, chama services
│   ├── middlewares/     # Auth, permissões (RBAC), validação, erros
│   ├── models/          # Tipos e interfaces das entidades
│   ├── routes/          # Definição das rotas da API
│   ├── services/        # Regras de negócio
│   ├── repositories/    # Queries ao banco (via Prisma)
│   ├── utils/           # Helpers, formatadores, logger
│   ├── validators/      # Schemas de validação (Zod/Joi)
│   ├── jobs/            # Tarefas agendadas (alertas, relatórios)
│   └── types/           # Tipagens globais
│
└── tests/
    ├── unit/            # Testes de services e utils
    ├── integration/     # Testes de rotas com banco real
    └── e2e/             # Testes de fluxos completos
```

## Módulos da API

| Módulo         | Rota base           | Descrição                          |
|----------------|---------------------|------------------------------------|
| Auth           | `/api/auth`         | Login, logout, refresh token       |
| Usuários       | `/api/usuarios`     | CRUD de usuários e perfis          |
| Produtos       | `/api/produtos`     | Cadastro e consulta de medicamentos|
| Estoque        | `/api/estoque`      | Movimentações e saldos             |
| Dispensação    | `/api/dispensacao`  | Registro de saídas                 |
| Compras        | `/api/compras`      | Pedidos e fornecedores             |
| Vencimentos    | `/api/vencimentos`  | Alertas de lotes a vencer          |
| Relatórios     | `/api/relatorios`   | Exportação e consolidados          |
| IA / Previsão  | `/api/previsao`     | Previsão de demanda                |

## Perfis RBAC

```
PROPRIETARIO  → acesso total
GERENTE       → sem configurações técnicas
COMPRAS       → estoque, compras, fornecedores
ATENDENTE     → consulta e dispensação
TI            → configurações, logs, usuários
```

## Variáveis de ambiente

```env
DATABASE_URL=
JWT_SECRET=
JWT_EXPIRES_IN=
PORT=
NODE_ENV=
```
