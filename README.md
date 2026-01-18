# Lovable Vote App

Aplicativo Ionic/Angular para automação de votação com Playwright.

## 🚀 Funcionalidades

- **Automação 100% automática** com Playwright controlando navegador Chromium
- **Delays humanos** aleatórios para evitar detecção (5-15 segundos entre ações)
- **Console de debug** em tempo real mostrando cada etapa
- **Anti-detecção** de automação configurada
- Interface moderna com Ionic Framework

## 📋 Pré-requisitos

- Node.js 18+
- npm ou yarn

## 🔧 Instalação

### Frontend (Ionic/Angular)

```bash
npm install
ionic serve
```

O app estará disponível em `http://localhost:4200`

### Backend (Playwright)

```bash
cd backend
npm install
npx playwright install chromium
npm start
```

O servidor estará disponível em `http://localhost:3001`

## 🎮 Como Usar

1. Acesse o app no navegador
2. Informe quantos emails você quer usar
3. Digite os emails na próxima tela
4. Na página de votação, clique em **"Iniciar Votação Automática (Playwright)"**
5. Um navegador Chromium será aberto e controlado automaticamente
6. Acompanhe o progresso no console de debug

## 🛠️ Tecnologias

- **Frontend:** Ionic 7, Angular 15, TypeScript
- **Backend:** Node.js, Express, Playwright
- **Automação:** Playwright com Chromium

## 📁 Estrutura do Projeto

```
lovable-vote-app/
├── src/                    # Código fonte Angular/Ionic
│   ├── app/
│   │   ├── home/          # Página inicial
│   │   ├── emails/        # Página de entrada de emails
│   │   └── vote/          # Página de votação com automação
│   └── ...
├── backend/               # Servidor de automação
│   ├── server.js         # API Express + Playwright
│   └── package.json
└── package.json
```

## ⚙️ API do Backend

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/health` | GET | Verificar status do servidor |
| `/api/vote` | POST | Iniciar votação (body: `{ emails: [...] }`) |
| `/api/vote/status/:sessionId` | GET | Verificar status da votação |
| `/api/vote/cancel/:sessionId` | POST | Cancelar votação |

## 📝 Licença

MIT
