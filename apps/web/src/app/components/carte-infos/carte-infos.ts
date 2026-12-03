import { Component, input } from '@angular/core';
import { LigneInfo } from '../../models/ligne-info';

@Component({
  imports: [],
  selector: 'app-carte-infos',
  styleUrl: './carte-infos.scss',
  templateUrl: './carte-infos.html',
})
export class CarteInfos {
  lignes = input.required<LigneInfo[]>();
}