import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JournalRecent } from './journal-recent';

describe('JournalRecent', () => {
  let component: JournalRecent;
  let fixture: ComponentFixture<JournalRecent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JournalRecent],
    }).compileComponents();

    fixture = TestBed.createComponent(JournalRecent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
