import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-emails',
  templateUrl: './emails.page.html',
  styleUrls: ['./emails.page.scss'],
})
export class EmailsPage implements OnInit {
  emailCount: number = 5;
  emailsForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private alertController: AlertController
  ) {
    this.emailsForm = this.fb.group({});
  }

  ngOnInit() {
    const savedCount = localStorage.getItem('emailCount');
    if (savedCount) {
      this.emailCount = parseInt(savedCount, 10);
    }
    
    this.createForm();
  }

  createForm() {
    const formControls: { [key: string]: any } = {};
    
    for (let i = 0; i < this.emailCount; i++) {
      formControls['email' + i] = ['', [Validators.required, Validators.email]];
    }
    
    this.emailsForm = this.fb.group(formControls);
  }

  get emailControls() {
    return Object.keys(this.emailsForm.controls);
  }

  async submitEmails() {
    if (this.emailsForm.invalid) {
      const alert = await this.alertController.create({
        header: 'Formulário inválido',
        message: 'Por favor, verifique se todos os emails estão preenchidos corretamente',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    // Salvar emails no localStorage
    const emails = [];
    for (let i = 0; i < this.emailCount; i++) {
      emails.push(this.emailsForm.get('email' + i)?.value);
    }
    
    localStorage.setItem('votingEmails', JSON.stringify(emails));
    
    // Navegar para a página de votação
    this.router.navigate(['/vote']);
  }
}
