import { Component, input } from '@angular/core';

@Component({
  selector: 'app-logo-loader',
  templateUrl: './logo-loader.html',
  styleUrl: './logo-loader.scss',
})
export class LogoLoaderComponent {
  readonly label = input('Loading');
}
