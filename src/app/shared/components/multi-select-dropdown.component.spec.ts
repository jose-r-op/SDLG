import { TestBed } from '@angular/core/testing';
import { SIZE_GROUPS } from '../../core/config/catalog-options';
import { MultiSelectDropdownComponent } from './multi-select-dropdown.component';

describe('MultiSelectDropdownComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MultiSelectDropdownComponent]
    }).compileComponents();
  });

  it('toggles options and emits updated selection arrays', () => {
    const fixture = TestBed.createComponent(MultiSelectDropdownComponent);
    const component = fixture.componentInstance;

    const emissions: string[][] = [];
    component.selectedChange.subscribe((val) => emissions.push(val));

    fixture.componentRef.setInput('groups', SIZE_GROUPS);
    fixture.componentRef.setInput('selected', ['M', 'L']);
    fixture.detectChanges();

    component.toggleOption('XL');
    expect(emissions[emissions.length - 1]).toEqual(['M', 'L', 'XL']);

    component.toggleOption('M');
    expect(emissions[emissions.length - 1]).toEqual(['L']);

    component.clearAll();
    expect(emissions[emissions.length - 1]).toEqual([]);
  });

  it('filters visible options by active group and search query', () => {
    const fixture = TestBed.createComponent(MultiSelectDropdownComponent);
    const component = fixture.componentInstance;

    fixture.componentRef.setInput('groups', SIZE_GROUPS);
    fixture.detectChanges();

    component.activeGroupId.set('CALZADO');
    expect(component.filteredOptions()).toContain('40');
    expect(component.filteredOptions()).not.toContain('XL');

    component.query.set('41');
    expect(component.filteredOptions()).toEqual(['41']);
  });
});
