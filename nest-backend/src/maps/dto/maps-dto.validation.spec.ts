import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CommuteQueryDto, RouteQueryDto } from './route-query.dto';
import { DistanceMatrixDto } from './distance-matrix.dto';
import { TravelMode } from './travel-mode.enum';

const ID_1 = '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11';
const ID_2 = '9a1e7b36-5c44-41f0-8f2d-0c7d6b5a4e22';

async function errorsFor<T extends object>(cls: new () => T, plain: object) {
  const instance = plainToInstance(cls, plain);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('RouteQueryDto', () => {
  it('accepts string query values and converts them to numbers', async () => {
    const dto = plainToInstance(RouteQueryDto, {
      destination_lat: '6.4281',
      destination_lng: '3.4219',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.destination_lat).toBe(6.4281);
  });

  it('defaults the mode to DRIVE', () => {
    const dto = plainToInstance(RouteQueryDto, {
      destination_lat: '6.4',
      destination_lng: '3.4',
    });

    expect(dto.mode).toBe(TravelMode.DRIVE);
  });

  it.each([
    [{ destination_lat: '91', destination_lng: '3.4' }, 'destination_lat'],
    [{ destination_lat: '-91', destination_lng: '3.4' }, 'destination_lat'],
    [{ destination_lat: '6.4', destination_lng: '181' }, 'destination_lng'],
    [{ destination_lat: 'abc', destination_lng: '3.4' }, 'destination_lat'],
    [{ destination_lng: '3.4' }, 'destination_lat'],
    [{ destination_lat: '6.4', destination_lng: '3.4', mode: 'FLY' }, 'mode'],
  ])('rejects %j', async (plain, property) => {
    expect(await errorsFor(RouteQueryDto, plain)).toContain(property);
  });

  it('rejects unknown query parameters', async () => {
    expect(
      await errorsFor(RouteQueryDto, {
        destination_lat: '6.4',
        destination_lng: '3.4',
        extra: 'x',
      }),
    ).toContain('extra');
  });
});

describe('CommuteQueryDto', () => {
  const base = { destination_lat: '6.4', destination_lng: '3.4' };

  it('accepts an ISO 8601 departure time', async () => {
    expect(
      await errorsFor(CommuteQueryDto, {
        ...base,
        departure_time: '2026-10-26T07:30:00Z',
      }),
    ).toEqual([]);
  });

  it('rejects a departure time that is not an ISO date-time', async () => {
    expect(
      await errorsFor(CommuteQueryDto, {
        ...base,
        departure_time: 'Monday morning',
      }),
    ).toContain('departure_time');
  });
});

describe('DistanceMatrixDto', () => {
  const valid = {
    property_ids: [ID_1, ID_2],
    destinations: [{ latitude: 6.4281, longitude: 3.4219, label: 'Office' }],
  };

  it('accepts a valid body and applies defaults', async () => {
    const dto = plainToInstance(DistanceMatrixDto, valid);

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.mode).toBe(TravelMode.DRIVE);
    expect(dto.include_traffic).toBe(false);
  });

  it('rejects an empty property list', async () => {
    expect(
      await errorsFor(DistanceMatrixDto, { ...valid, property_ids: [] }),
    ).toContain('property_ids');
  });

  it('rejects more than 10 properties', async () => {
    const ids = Array.from(
      { length: 11 },
      (_, i) => `3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b${String(i).padStart(2, '0')}`,
    );

    expect(
      await errorsFor(DistanceMatrixDto, { ...valid, property_ids: ids }),
    ).toContain('property_ids');
  });

  it('rejects duplicate property ids', async () => {
    expect(
      await errorsFor(DistanceMatrixDto, {
        ...valid,
        property_ids: [ID_1, ID_1],
      }),
    ).toContain('property_ids');
  });

  it('rejects property ids that are not UUIDs', async () => {
    expect(
      await errorsFor(DistanceMatrixDto, {
        ...valid,
        property_ids: ['not-a-uuid'],
      }),
    ).toContain('property_ids');
  });

  it('rejects an empty destinations list', async () => {
    expect(
      await errorsFor(DistanceMatrixDto, { ...valid, destinations: [] }),
    ).toContain('destinations');
  });

  it('rejects more than 25 destinations', async () => {
    const destinations = Array.from({ length: 26 }, () => ({
      latitude: 6.4,
      longitude: 3.4,
    }));

    expect(
      await errorsFor(DistanceMatrixDto, { ...valid, destinations }),
    ).toContain('destinations');
  });

  it('rejects out-of-range coordinates inside a destination', async () => {
    const dto = plainToInstance(DistanceMatrixDto, {
      ...valid,
      destinations: [{ latitude: 95, longitude: 3.4 }],
    });

    const errors = await validate(dto);

    expect(errors[0].property).toBe('destinations');
    expect(errors[0].children?.length).toBeGreaterThan(0);
  });

  it('rejects an unknown mode and a non-boolean include_traffic', async () => {
    const errors = await errorsFor(DistanceMatrixDto, {
      ...valid,
      mode: 'TELEPORT',
      include_traffic: 'yes',
    });

    expect(errors).toEqual(expect.arrayContaining(['mode', 'include_traffic']));
  });
});