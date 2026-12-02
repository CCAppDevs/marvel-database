import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { HomePage } from './home';

describe('HomePage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the health result from /api/health', async () => {
    const fixture = TestBed.createComponent(HomePage);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();

    http.expectOne('/api/health').flush({ ok: true, counts: { people: 12, movies: 3 } });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).querySelector('[data-testid=health]')?.textContent;
    expect(text).toContain('API ok');
    expect(text).toContain('12 people, 3 movies');
    http.verify();
  });

  it('links to sample Person and Character pages', async () => {
    const fixture = TestBed.createComponent(HomePage);
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/health').flush({ ok: true, counts: { people: 1, movies: 1 } });
    await fixture.whenStable();
    const hrefs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a.n')).map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toContain('/people/1');
    expect(hrefs).toContain('/characters/1');
  });
});
