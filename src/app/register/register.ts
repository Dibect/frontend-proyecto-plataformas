import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, RegistroRequest } from '../core/auth/auth.service';
import { ROLE_HOME } from '../core/auth/roles';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.enfocarPrimerInvalido();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    const request: RegistroRequest = this.form.getRawValue();
    this.auth.register(request).subscribe({
      next: response => {
        const destination = ROLE_HOME[response.usuario.rol] ?? '/';
        void this.router.navigate([destination]);
      },
      error: (message: string) => {
        this.errorMessage.set(message);
        this.loading.set(false);
      },
    });
  }

  private enfocarPrimerInvalido(): void {
    const order: (keyof typeof this.form.controls)[] = ['nombre', 'apellido', 'email', 'password'];
    for (const name of order) {
      if (!this.form.controls[name].invalid) continue;
      this.host.nativeElement.querySelector<HTMLInputElement>(`#${name}`)?.focus();
      return;
    }
  }
}
