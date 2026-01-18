import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { HttpClient } from '@angular/common/http';
import { Subscription, interval } from 'rxjs';
import { switchMap, takeWhile } from 'rxjs/operators';

interface VoteLog {
  time: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface VoteResult {
  email: string;
  success: boolean;
  attempts: number;
}

interface VoteStatus {
  status: 'starting' | 'launching_browser' | 'processing' | 'completed' | 'error' | 'cancelled';
  totalEmails: number;
  currentIndex: number;
  currentEmail: string;
  results: VoteResult[];
  logs: VoteLog[];
  startTime: string;
  endTime?: string;
  error?: string;
}

@Component({
  selector: 'app-vote',
  templateUrl: './vote.page.html',
  styleUrls: ['./vote.page.scss'],
})
export class VotePage implements OnInit, OnDestroy {
  private apiUrl = 'http://localhost:3001/api';
  private statusSubscription: Subscription | null = null;
  
  emails: string[] = [];
  currentEmailIndex: number = 0;
  currentEmail: string = '';
  totalEmails: number = 0;
  isVoting: boolean = false;
  isVotingComplete: boolean = false;
  statusMessage: string = 'Preparando para votar...';
  
  // Resultados
  voteResults: boolean[] = [];
  successfulVotes: number = 0;
  
  // Sistema de Logs
  logs: { timestamp: Date; type: 'info' | 'success' | 'warning' | 'error'; message: string }[] = [];
  showLogs: boolean = true;
  
  // Estado do backend
  backendStatus: 'checking' | 'online' | 'offline' = 'checking';
  sessionId: string = '';
  
  // Modo de operação
  operationMode: 'auto' | 'semi-auto' = 'auto';
  
  constructor(
    private router: Router,
    private alertController: AlertController,
    private http: HttpClient
  ) {}
  
  ngOnInit() {
    this.addLog('info', '🚀 Inicializando página de votação...');
    
    // Verificar status do backend
    this.checkBackendStatus();
    
    const savedEmails = localStorage.getItem('votingEmails');
    if (savedEmails) {
      this.emails = JSON.parse(savedEmails);
      this.totalEmails = this.emails.length;
      this.addLog('info', `📧 ${this.totalEmails} email(s) carregado(s)`);
      
      if (this.totalEmails === 0) {
        this.addLog('error', '❌ Nenhum email encontrado, redirecionando...');
        this.router.navigate(['/home']);
        return;
      }
      
      this.currentEmail = this.emails[0];
      this.voteResults = new Array(this.totalEmails).fill(false);
    } else {
      this.addLog('error', '❌ Dados de emails não encontrados');
      this.router.navigate(['/home']);
    }
  }
  
  ngOnDestroy() {
    if (this.statusSubscription) {
      this.statusSubscription.unsubscribe();
    }
  }
  
  // Verificar se o backend está rodando
  checkBackendStatus() {
    this.backendStatus = 'checking';
    this.addLog('info', '🔍 Verificando servidor de automação...');
    
    this.http.get<{ status: string; message: string }>(`${this.apiUrl}/health`).subscribe({
      next: (response) => {
        this.backendStatus = 'online';
        this.addLog('success', '✅ Servidor de automação online!');
        this.addLog('info', '🤖 Modo automático com Playwright disponível');
      },
      error: (error) => {
        this.backendStatus = 'offline';
        this.addLog('error', '❌ Servidor de automação offline');
        this.addLog('warning', '⚠️ Execute: cd backend && npm install && npm start');
      }
    });
  }
  
  get progress(): number {
    return this.totalEmails > 0 ? (this.currentEmailIndex + 1) / this.totalEmails : 0;
  }
  
  // Iniciar votação automática com Playwright
  async startVotingProcess() {
    if (this.backendStatus !== 'online') {
      this.addLog('error', '❌ Servidor de automação não está rodando!');
      this.showBackendInstructions();
      return;
    }
    
    this.addLog('info', '▶️ Iniciando votação AUTOMÁTICA com Playwright');
    this.addLog('info', '🤖 O navegador será controlado automaticamente');
    
    this.isVoting = true;
    this.statusMessage = 'Iniciando automação...';
    
    // Chamar o backend para iniciar a votação
    this.http.post<{ sessionId: string; message: string; totalEmails: number }>(
      `${this.apiUrl}/vote`,
      { emails: this.emails }
    ).subscribe({
      next: (response) => {
        this.sessionId = response.sessionId;
        this.addLog('success', `✅ Sessão iniciada: ${this.sessionId}`);
        this.addLog('info', '💻 Um navegador Chromium será aberto automaticamente');
        
        // Iniciar polling do status
        this.startStatusPolling();
      },
      error: (error) => {
        this.addLog('error', `❌ Erro ao iniciar votação: ${error.message}`);
        this.isVoting = false;
      }
    });
  }
  
  // Polling do status da votação
  startStatusPolling() {
    this.statusSubscription = interval(1500).pipe(
      switchMap(() => this.http.get<VoteStatus>(`${this.apiUrl}/vote/status/${this.sessionId}`)),
      takeWhile(status => 
        status.status !== 'completed' && 
        status.status !== 'error' && 
        status.status !== 'cancelled',
        true
      )
    ).subscribe({
      next: (status) => {
        this.updateFromBackendStatus(status);
      },
      error: (error) => {
        this.addLog('error', `❌ Erro ao obter status: ${error.message}`);
      }
    });
  }
  
  // Atualizar UI com status do backend
  updateFromBackendStatus(status: VoteStatus) {
    this.currentEmailIndex = status.currentIndex;
    this.currentEmail = status.currentEmail;
    
    // Processar novos logs do backend
    const existingLogCount = this.logs.filter(l => l.message.startsWith('[Backend]')).length;
    const newLogs = status.logs.slice(existingLogCount);
    
    for (const log of newLogs) {
      this.addLog(log.type, `[Backend] ${log.message}`);
    }
    
    // Atualizar mensagem de status
    switch (status.status) {
      case 'launching_browser':
        this.statusMessage = 'Iniciando navegador Chromium...';
        break;
      case 'processing':
        this.statusMessage = `Processando: ${status.currentEmail}`;
        break;
      case 'completed':
        this.processBackendResults(status);
        break;
      case 'error':
        this.addLog('error', `❌ Erro: ${status.error}`);
        this.isVoting = false;
        break;
      case 'cancelled':
        this.addLog('warning', '⚠️ Votação cancelada');
        this.isVoting = false;
        break;
    }
  }
  
  // Processar resultados finais do backend
  processBackendResults(status: VoteStatus) {
    this.successfulVotes = status.results.filter(r => r.success).length;
    
    // Atualizar array de resultados
    for (let i = 0; i < status.results.length; i++) {
      this.voteResults[i] = status.results[i].success;
    }
    
    this.completeVoting();
  }
  
  // Cancelar votação
  async cancelVoting() {
    const alert = await this.alertController.create({
      header: 'Cancelar Votação',
      message: 'Deseja realmente cancelar a votação em andamento?',
      buttons: [
        { text: 'Não', role: 'cancel' },
        {
          text: 'Sim, cancelar',
          handler: () => {
            this.http.post(`${this.apiUrl}/vote/cancel/${this.sessionId}`, {}).subscribe({
              next: () => {
                this.addLog('warning', '⚠️ Cancelamento solicitado');
              }
            });
          }
        }
      ]
    });
    await alert.present();
  }
  
  // Mostrar instruções para iniciar o backend
  async showBackendInstructions() {
    const alert = await this.alertController.create({
      header: 'Servidor Offline',
      message: `
        O servidor de automação não está rodando.
        
        Para iniciar, execute no terminal:
        
        cd backend
        npm install
        npm start
        
        Depois clique em "Verificar Novamente"
      `,
      buttons: [
        { text: 'Fechar', role: 'cancel' },
        {
          text: 'Verificar Novamente',
          handler: () => {
            this.checkBackendStatus();
          }
        }
      ]
    });
    await alert.present();
  }
  
  completeVoting() {
    this.addLog('success', '🎉 Processo de votação concluído!');
    this.addLog('info', `📊 Resumo: ${this.successfulVotes}/${this.totalEmails} votos enviados`);
    
    this.isVoting = false;
    this.isVotingComplete = true;
    
    // Salvar resultados
    const results = {
      date: new Date().toISOString(),
      totalEmails: this.totalEmails,
      successfulVotes: this.successfulVotes,
      emails: this.emails,
      results: this.voteResults
    };
    localStorage.setItem('lastVoteResults', JSON.stringify(results));
    this.addLog('success', '💾 Resultados salvos');
    
    // Cancelar subscription
    if (this.statusSubscription) {
      this.statusSubscription.unsubscribe();
    }
  }
  
  startOver() {
    localStorage.removeItem('votingEmails');
    localStorage.removeItem('lastVoteResults');
    this.router.navigate(['/home']);
  }
  
  // Sistema de Logs
  addLog(type: 'info' | 'success' | 'warning' | 'error', message: string) {
    const log = {
      timestamp: new Date(),
      type,
      message
    };
    this.logs.unshift(log); // Adiciona no início para mostrar mais recentes primeiro
    
    // Também envia para o console do navegador
    const consolePrefix = `[${log.timestamp.toLocaleTimeString()}]`;
    switch (type) {
      case 'success':
        console.log(`%c${consolePrefix} ${message}`, 'color: green; font-weight: bold');
        break;
      case 'warning':
        console.warn(`${consolePrefix} ${message}`);
        break;
      case 'error':
        console.error(`${consolePrefix} ${message}`);
        break;
      default:
        console.log(`${consolePrefix} ${message}`);
    }
    
    // Limitar a 100 logs para não sobrecarregar a memória
    if (this.logs.length > 100) {
      this.logs.pop();
    }
  }
  
  toggleLogs() {
    this.showLogs = !this.showLogs;
  }
  
  clearLogs() {
    this.logs = [];
    this.addLog('info', '🗑️ Logs limpos');
  }
}
