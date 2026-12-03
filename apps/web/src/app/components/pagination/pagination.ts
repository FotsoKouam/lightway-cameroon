import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class Pagination {
  page = input.required<number>();
  pages = input.required<number[]>();
  intervalle = input<string>('');
  precedent = output<void>();
  suivant = output<void>();
  aller = output<number>();
}