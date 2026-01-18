import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
})
export class HomePage {
  emailCount: number = 5;

  constructor(
    private router: Router,
    private alertController: AlertController
  ) {}

  async startVoting() {
    if (!this.emailCount || this.emailCount < 1) {
      const alert = await this.alertController.create({
        header: 'Valor inválido',
        message: 'Por favor, informe um número válido de emails (mínimo 1)',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    // Salvar no localStorage
    localStorage.setItem('emailCount', this.emailCount.toString());
    
    // Navegar para a página de emails
    this.router.navigate(['/emails']);
  }
}
