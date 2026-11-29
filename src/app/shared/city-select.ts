import {
  Component,
  ElementRef,
  HostListener,
  computed,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export const EGYPT_GOVERNORATES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'Dakahlia',
  'Red Sea',
  'Beheira',
  'Fayoum',
  'Gharbia',
  'Ismailia',
  'Menofia',
  'Minya',
  'Qaliubiya',
  'New Valley',
  'Suez',
  'Aswan',
  'Assiut',
  'Beni Suef',
  'Port Said',
  'Damietta',
  'Sharkia',
  'South Sinai',
  'Kafr Al Sheikh',
  'Matrouh',
  'Luxor',
  'Qena',
  'North Sinai',
  'Sohag',
];

@Component({
  selector: 'app-city-select',
  templateUrl: './city-select.html',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CitySelectComponent),
      multi: true,
    },
  ],
})
export class CitySelectComponent implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly labeled = input(false);

  readonly query = signal('');
  readonly open = signal(false);
  readonly filtered = computed(() => {
    const term = this.query().trim().toLowerCase();
    if (!term) {
      return EGYPT_GOVERNORATES;
    }
    return EGYPT_GOVERNORATES.filter((city) => city.toLowerCase().includes(term));
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.query.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  onInput(value: string): void {
    this.query.set(value);
    this.open.set(true);
    const match = EGYPT_GOVERNORATES.find((city) => city.toLowerCase() === value.trim().toLowerCase());
    this.onChange(match ?? '');
  }

  pick(city: string): void {
    this.query.set(city);
    this.onChange(city);
    this.open.set(false);
  }

  close(): void {
    this.open.set(false);
    this.onTouched();
  }

  @HostListener('document:mousedown', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
