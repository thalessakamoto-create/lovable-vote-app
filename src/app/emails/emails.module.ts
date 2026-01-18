import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { EmailsPageRoutingModule } from './emails-routing.module';
import { EmailsPage } from './emails.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    EmailsPageRoutingModule
  ],
  declarations: [EmailsPage]
})
export class EmailsPageModule {}
