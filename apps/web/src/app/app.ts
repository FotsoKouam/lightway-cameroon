import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Notifications } from './components/notifications/notifications';

@Component({
  imports: [RouterOutlet, Notifications],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
