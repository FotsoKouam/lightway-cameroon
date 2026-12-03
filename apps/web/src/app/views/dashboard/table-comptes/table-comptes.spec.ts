import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TableComptes } from './table-comptes';

describe('TableComptes', () => {
  let component: TableComptes;
  let fixture: ComponentFixture<TableComptes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableComptes],
    }).compileComponents();

    fixture = TestBed.createComponent(TableComptes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
