const express = require('express');
const cors = require('cors');
const { chromium } = require('playwright');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Status das votações em andamento
const votingStatus = new Map();

// Função para delay aleatório (parecer mais humano)
function humanDelay(min = 1000, max = 3000) {
  const delay = min + Math.random() * (max - min);
  return new Promise(resolve => setTimeout(resolve, delay));
}

// Função para gerar movimento de mouse mais humano
function getRandomOffset() {
  return Math.floor(Math.random() * 10) - 5;
}

// Endpoint para verificar status do servidor
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Servidor de automação rodando' });
});

// Endpoint para iniciar votação
app.post('/api/vote', async (req, res) => {
  const { emails } = req.body;
  
  if (!emails || !Array.isArray(emails) || emails.length === 0) {
    return res.status(400).json({ error: 'Lista de emails é obrigatória' });
  }

  const sessionId = Date.now().toString();
  
  // Inicializar status
  votingStatus.set(sessionId, {
    status: 'starting',
    totalEmails: emails.length,
    currentIndex: 0,
    currentEmail: '',
    results: [],
    logs: [],
    startTime: new Date().toISOString()
  });

  // Responder imediatamente com o sessionId
  res.json({ 
    sessionId, 
    message: 'Votação iniciada',
    totalEmails: emails.length 
  });

  // Executar votação em background
  processVoting(sessionId, emails);
});

// Endpoint para verificar status da votação
app.get('/api/vote/status/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const status = votingStatus.get(sessionId);
  
  if (!status) {
    return res.status(404).json({ error: 'Sessão não encontrada' });
  }
  
  res.json(status);
});

// Endpoint para cancelar votação
app.post('/api/vote/cancel/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const status = votingStatus.get(sessionId);
  
  if (status) {
    status.status = 'cancelled';
    status.logs.push({ time: new Date().toISOString(), type: 'warning', message: 'Votação cancelada pelo usuário' });
  }
  
  res.json({ message: 'Cancelamento solicitado' });
});

// Função principal de automação
async function processVoting(sessionId, emails) {
  const status = votingStatus.get(sessionId);
  let browser = null;
  
  const addLog = (type, message) => {
    const log = { time: new Date().toISOString(), type, message };
    status.logs.push(log);
    console.log(`[${sessionId}] [${type.toUpperCase()}] ${message}`);
  };

  try {
    addLog('info', '🚀 Iniciando navegador Chromium...');
    status.status = 'launching_browser';
    
    browser = await chromium.launch({
      headless: false, // Mostrar navegador para debug (mude para true em produção)
      slowMo: 100, // Adiciona delay entre ações para parecer mais humano
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-features=IsolateOrigins,site-per-process',
        '--no-sandbox'
      ]
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1366, height: 768 },
      locale: 'pt-BR'
    });

    // Adicionar scripts para evitar detecção de automação
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
    });

    const page = await context.newPage();
    addLog('success', '✅ Navegador iniciado com sucesso');

    const voteUrl = 'https://lovable-for-schools.lovable.app/school/universidade-de-s-o-paulo?ref=4B16E9D7C0';

    for (let i = 0; i < emails.length; i++) {
      // Verificar se foi cancelado
      if (status.status === 'cancelled') {
        addLog('warning', '⚠️ Votação cancelada');
        break;
      }

      const email = emails[i];
      status.currentIndex = i;
      status.currentEmail = email;
      status.status = 'processing';
      
      addLog('info', `📧 [${i + 1}/${emails.length}] Processando: ${email}`);

      let success = false;
      let attempts = 0;
      const maxAttempts = 3;

      while (!success && attempts < maxAttempts) {
        attempts++;
        
        try {
          // Navegar para a página
          addLog('info', `🌐 Acessando página de votação (tentativa ${attempts})...`);
          await page.goto(voteUrl, { waitUntil: 'networkidle', timeout: 30000 });
          
          // Delay humano após carregar página
          await humanDelay(2000, 4000);

          // Procurar e clicar no botão "Vote for This School"
          addLog('info', '🔍 Procurando botão "Vote for This School"...');
          
          // Tentar diferentes seletores possíveis
          const voteButtonSelectors = [
            'button:has-text("Vote for This School")',
            'button:has-text("Vote")',
            '[data-testid="vote-button"]',
            '.vote-button',
            'button.primary:has-text("Vote")'
          ];

          let voteButton = null;
          for (const selector of voteButtonSelectors) {
            try {
              voteButton = await page.waitForSelector(selector, { timeout: 5000 });
              if (voteButton) {
                addLog('success', `✅ Botão encontrado: ${selector}`);
                break;
              }
            } catch (e) {
              // Tentar próximo seletor
            }
          }

          if (!voteButton) {
            addLog('warning', '⚠️ Botão de voto não encontrado, tentando localizar por texto...');
            // Tentar encontrar qualquer botão com texto relacionado a voto
            const buttons = await page.$$('button');
            for (const btn of buttons) {
              const text = await btn.textContent();
              if (text && text.toLowerCase().includes('vote')) {
                voteButton = btn;
                addLog('success', `✅ Botão encontrado por texto: "${text}"`);
                break;
              }
            }
          }

          if (voteButton) {
            // Scroll até o botão
            await voteButton.scrollIntoViewIfNeeded();
            await humanDelay(500, 1000);
            
            // Clicar no botão
            addLog('info', '🖱️ Clicando no botão de votação...');
            await voteButton.click();
            await humanDelay(2000, 3000);
          } else {
            addLog('error', '❌ Não foi possível encontrar o botão de votação');
            throw new Error('Botão de votação não encontrado');
          }

          // Procurar campo de email
          addLog('info', '🔍 Procurando campo de email...');
          
          const emailInputSelectors = [
            'input[type="email"]',
            'input[name="email"]',
            'input[placeholder*="email"]',
            'input[placeholder*="Email"]',
            '#email',
            '.email-input'
          ];

          let emailInput = null;
          for (const selector of emailInputSelectors) {
            try {
              emailInput = await page.waitForSelector(selector, { timeout: 5000 });
              if (emailInput) {
                addLog('success', `✅ Campo de email encontrado: ${selector}`);
                break;
              }
            } catch (e) {
              // Tentar próximo seletor
            }
          }

          if (emailInput) {
            // Limpar campo e digitar email de forma humana
            await emailInput.click();
            await humanDelay(300, 600);
            await emailInput.fill(''); // Limpar
            
            // Digitar email caractere por caractere (mais humano)
            addLog('info', `✏️ Digitando email: ${email}`);
            for (const char of email) {
              await emailInput.type(char, { delay: 50 + Math.random() * 100 });
            }
            
            await humanDelay(1000, 2000);
          } else {
            addLog('error', '❌ Campo de email não encontrado');
            throw new Error('Campo de email não encontrado');
          }

          // Procurar e clicar no botão de enviar
          addLog('info', '🔍 Procurando botão de enviar...');
          
          const submitButtonSelectors = [
            'button:has-text("Send Magic Link")',
            'button:has-text("Send")',
            'button:has-text("Submit")',
            'button:has-text("Enviar")',
            'button[type="submit"]',
            'form button'
          ];

          let submitButton = null;
          for (const selector of submitButtonSelectors) {
            try {
              submitButton = await page.waitForSelector(selector, { timeout: 3000 });
              if (submitButton) {
                addLog('success', `✅ Botão de enviar encontrado: ${selector}`);
                break;
              }
            } catch (e) {
              // Tentar próximo seletor
            }
          }

          if (submitButton) {
            await humanDelay(500, 1000);
            addLog('info', '📤 Enviando formulário...');
            await submitButton.click();
            
            // Aguardar resposta
            await humanDelay(3000, 5000);
            
            // Verificar se houve sucesso (procurar mensagem de confirmação)
            const pageContent = await page.content();
            const successIndicators = ['success', 'sent', 'check your email', 'magic link', 'enviado', 'sucesso'];
            const hasSuccess = successIndicators.some(indicator => 
              pageContent.toLowerCase().includes(indicator)
            );

            if (hasSuccess) {
              addLog('success', `✅ Magic link enviado com sucesso para ${email}!`);
              success = true;
              status.results.push({ email, success: true, attempts });
            } else {
              // Verificar se há mensagem de erro
              const errorIndicators = ['error', 'failed', 'rate limit', 'too many', 'erro', 'falha'];
              const hasError = errorIndicators.some(indicator => 
                pageContent.toLowerCase().includes(indicator)
              );

              if (hasError) {
                addLog('warning', `⚠️ Possível erro detectado, tentando novamente...`);
                await humanDelay(5000, 10000); // Esperar mais antes de tentar novamente
              } else {
                // Assumir sucesso se não houver erro claro
                addLog('success', `✅ Formulário enviado para ${email} (assumindo sucesso)`);
                success = true;
                status.results.push({ email, success: true, attempts });
              }
            }
          } else {
            addLog('error', '❌ Botão de enviar não encontrado');
            throw new Error('Botão de enviar não encontrado');
          }

        } catch (error) {
          addLog('error', `❌ Erro na tentativa ${attempts}: ${error.message}`);
          
          if (attempts < maxAttempts) {
            const waitTime = 5000 + (attempts * 2000); // Aumentar tempo de espera a cada tentativa
            addLog('info', `⏳ Aguardando ${waitTime/1000}s antes da próxima tentativa...`);
            await humanDelay(waitTime, waitTime + 2000);
          }
        }
      }

      if (!success) {
        addLog('error', `❌ Falha ao processar ${email} após ${maxAttempts} tentativas`);
        status.results.push({ email, success: false, attempts });
      }

      // Delay entre emails (parecer mais humano)
      if (i < emails.length - 1) {
        const delayBetween = 5000 + Math.random() * 10000; // 5-15 segundos
        addLog('info', `⏳ Aguardando ${(delayBetween/1000).toFixed(1)}s antes do próximo email...`);
        await humanDelay(delayBetween, delayBetween + 1000);
      }
    }

    // Finalizar
    status.status = 'completed';
    const successCount = status.results.filter(r => r.success).length;
    addLog('success', `🎉 Votação concluída! ${successCount}/${emails.length} votos enviados com sucesso`);

  } catch (error) {
    addLog('error', `❌ Erro fatal: ${error.message}`);
    status.status = 'error';
    status.error = error.message;
  } finally {
    if (browser) {
      addLog('info', '🔒 Fechando navegador...');
      await browser.close();
    }
    status.endTime = new Date().toISOString();
  }
}

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`\n🚀 Servidor de automação rodando em http://localhost:${PORT}`);
  console.log(`📋 Endpoints disponíveis:`);
  console.log(`   GET  /api/health - Verificar status do servidor`);
  console.log(`   POST /api/vote - Iniciar votação (body: { emails: [...] })`);
  console.log(`   GET  /api/vote/status/:sessionId - Verificar status da votação`);
  console.log(`   POST /api/vote/cancel/:sessionId - Cancelar votação\n`);
});
