import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { VotePageRoutingModule } from './vote-routing.module';
import { VotePage } from './vote.page';
import { SafeUrlPipe } from './safe-url.pipe';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    VotePageRoutingModule
  ],
  declarations: [VotePage, SafeUrlPipe]
})
export class VotePageModule {}
