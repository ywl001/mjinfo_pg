import { Component, effect } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { AppEventType, EventBus } from '../../services/event.bus';
import { AppStore } from '../../services/app.store';
import { LocalStorgeService } from '../../services/local-storge.service';
import { LocalStorageKey } from '../../app-type';

@Component({
  selector: 'app-auth-dialog',
  imports: [MatFormFieldModule, MatInputModule, ReactiveFormsModule, MatButtonModule, MatDialogModule],
  templateUrl: './auth-dialog.html',
  styleUrls: ['./auth-dialog.scss']
})
export class AuthDialog {

  mode: 'login' | 'register' = 'login';
  form: FormGroup;
  message = '';
  loading = false;

  constructor(
    private fb: FormBuilder,
    private eventBus: EventBus,
    private store: AppStore,
    private dialogRef: MatDialogRef<AuthDialog>,
    private local: LocalStorgeService
  ) {

    const user  = local.getObject(LocalStorageKey.USER)

    this.form = this.fb.group({
      username: [user?.username || '', Validators.required],
      password: [user?.password || '', [Validators.required, Validators.minLength(3)]],
      real_name: [''],
      unit: ['']
    });

    this.eventBus.on(AppEventType.REGISTER_RESULT, e => {
      if (e.message === '注册成功') {
        this.message = '注册成功，请登录';
        this.switchMode();
      }else{
        this.message = e.message
      }
    })
  }

  switchMode() {
    this.mode = this.mode === 'login' ? 'register' : 'login';
    this.message = '';
  }

  submit() {
    if (this.form.invalid) return;

    this.loading = true;
    this.message = '';

    const url = this.mode === 'login' ? '/api/login' : '/api/register';
    if (this.mode === 'login') {
      this.eventBus.emit(AppEventType.LOGIN, this.form.value)
      this.dialogRef.close(true);
    } else {
      this.eventBus.emit(AppEventType.REGISTER, this.form.value)
    }
  }
}
