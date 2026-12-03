import { Component, input } from '@angular/core';

@Component({
  selector: 'app-barre-force',
  templateUrl: './barre-force.html',
  styleUrl: './barre-force.scss',
})
export class BarreForce {
  force = input<number>(0);
  segments: number[] = [1, 2, 3];
}