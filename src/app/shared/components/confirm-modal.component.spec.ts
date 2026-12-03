import { TestBed } from '@angular/core/testing';
import { ConfirmModalComponent } from './confirm-modal.component';

describe('ConfirmModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmModalComponent]
    }).compileComponents();
  });

  it('blocks destructive confirmation until the double-confirm checkbox is checked', () => {
    const fixture = TestBed.createComponent(ConfirmModalComponent);
    const component = fixture.componentInstance;

    let confirmedCalls = 0;
    component.confirmed.subscribe(() => {
      confirmedCalls++;
    });

    fixture.componentRef.setInput('config', {
      title: 'ELIMINAR PRENDA',
      message: 'Acción irreversible',
      confirmLabel: 'ELIMINAR DEFINITIVAMENTE',
      variant: 'danger',
      doubleConfirm: true
    });
    fixture.detectChanges();

    component.onConfirm();
    expect(confirmedCalls).toBe(0);

    component.secondCheck.set(true);
    fixture.detectChanges();

    component.onConfirm();
    expect(confirmedCalls).toBe(1);
  });

  it('allows immediate confirmation when doubleConfirm is false', () => {
    const fixture = TestBed.createComponent(ConfirmModalComponent);
    const component = fixture.componentInstance;

    let confirmedCalls = 0;
    component.confirmed.subscribe(() => {
      confirmedCalls++;
    });

    fixture.componentRef.setInput('config', {
      title: 'CONFIRMAR GUARDADO',
      message: '¿Guardar cambios?',
      confirmLabel: 'SÍ, GUARDAR',
      variant: 'primary'
    });
    fixture.detectChanges();

    component.onConfirm();
    expect(confirmedCalls).toBe(1);
  });
});
