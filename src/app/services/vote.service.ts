import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, interval, switchMap, takeWhile, map } from 'rxjs';

export interface VoteLog {
  time: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface VoteResult {
  email: string;
  success: boolean;
  attempts: number;
}

export interface VoteStatus {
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

export interface StartVoteResponse {
  sessionId: string;
  message: string;
  totalEmails: number;
}

@Injectable({
  providedIn: 'root'
})
export class VoteService {
  private apiUrl = 'http://localhost:3001/api';

  constructor(private http: HttpClient) {}

  // Verificar se o servidor está rodando
  checkHealth(): Observable<{ status: string; message: string }> {
    return this.http.get<{ status: string; message: string }>(`${this.apiUrl}/health`);
  }

  // Iniciar votação
  startVoting(emails: string[]): Observable<StartVoteResponse> {
    return this.http.post<StartVoteResponse>(`${this.apiUrl}/vote`, { emails });
  }

  // Obter status da votação
  getVoteStatus(sessionId: string): Observable<VoteStatus> {
    return this.http.get<VoteStatus>(`${this.apiUrl}/vote/status/${sessionId}`);
  }

  // Cancelar votação
  cancelVoting(sessionId: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/vote/cancel/${sessionId}`, {});
  }

  // Polling do status (atualiza a cada 2 segundos até completar)
  pollVoteStatus(sessionId: string): Observable<VoteStatus> {
    return interval(2000).pipe(
      switchMap(() => this.getVoteStatus(sessionId)),
      takeWhile(status => 
        status.status !== 'completed' && 
        status.status !== 'error' && 
        status.status !== 'cancelled', 
        true // incluir o último valor
      )
    );
  }
}
