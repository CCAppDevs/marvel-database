import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the health result from /api/health', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();

    http.expectOne('/api/health').flush({ ok: true, counts: { people: 12, movies: 3 } });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).querySelector('[data-testid=health]')?.textContent;
    expect(text).toContain('API ok');
    expect(text).toContain('12 people, 3 movies');
    http.verify();
  });
});
