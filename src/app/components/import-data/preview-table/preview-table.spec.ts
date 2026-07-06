import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreviewTable } from './preview-table';

describe('PreviewTable', () => {
  let component: PreviewTable;
  let fixture: ComponentFixture<PreviewTable>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PreviewTable]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PreviewTable);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
