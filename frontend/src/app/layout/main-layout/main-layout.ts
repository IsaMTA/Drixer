import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss'
})
export class MainLayout {
  navigation = [
    { label: 'Inicio', icon: 'home', route: '/dashboard' },
    { label: 'Guardarropa', icon: 'checkroom', route: '/wardrobe' },
    { label: 'Generar', icon: 'auto_awesome', route: '/outfits/generate' },
    { label: 'Mis outfits', icon: 'bookmark_border', route: '/outfits/saved' },
    { label: 'Perfil', icon: 'person', route: '/profile' }
  ];
}
