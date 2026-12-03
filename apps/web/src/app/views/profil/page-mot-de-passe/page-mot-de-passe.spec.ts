import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageMotDePasse } from './page-mot-de-passe';

describe('PageMotDePasse', () => {
  let component: PageMotDePasse;
  let fixture: ComponentFixture<PageMotDePasse>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageMotDePasse],
    }).compileComponents();

    fixture = TestBed.createComponent(PageMotDePasse);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
