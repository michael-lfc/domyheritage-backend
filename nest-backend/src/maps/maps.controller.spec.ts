import { MapsController } from './maps.controller';
import { TravelMode } from './dto/travel-mode.enum';

describe('MapsController', () => {
  const id = '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11';
  let service: {
    getRoute: jest.Mock;
    getCommute: jest.Mock;
    getDistanceMatrix: jest.Mock;
  };
  let controller: MapsController;

  beforeEach(() => {
    service = {
      getRoute: jest.fn().mockResolvedValue({ kind: 'route' }),
      getCommute: jest.fn().mockResolvedValue({ kind: 'commute' }),
      getDistanceMatrix: jest.fn().mockResolvedValue({ kind: 'matrix' }),
    };
    controller = new MapsController(service as any);
  });

  it('delegates GET :id/map/route to the service', async () => {
    const dto = {
      destination_lat: 6.4281,
      destination_lng: 3.4219,
      mode: TravelMode.DRIVE,
    };

    await expect(controller.getRoute(id, dto)).resolves.toEqual({
      kind: 'route',
    });
    expect(service.getRoute).toHaveBeenCalledWith(id, dto);
  });

  it('delegates GET :id/map/commute to the service', async () => {
    const dto = {
      destination_lat: 6.4281,
      destination_lng: 3.4219,
      mode: TravelMode.WALK,
      departure_time: '2026-10-26T07:30:00Z',
    };

    await expect(controller.getCommute(id, dto)).resolves.toEqual({
      kind: 'commute',
    });
    expect(service.getCommute).toHaveBeenCalledWith(id, dto);
  });

  it('delegates POST map/distance-matrix to the service', async () => {
    const dto = {
      property_ids: [id],
      destinations: [{ latitude: 6.4281, longitude: 3.4219 }],
      mode: TravelMode.DRIVE,
      include_traffic: false,
    };

    await expect(controller.getDistanceMatrix(dto)).resolves.toEqual({
      kind: 'matrix',
    });
    expect(service.getDistanceMatrix).toHaveBeenCalledWith(dto);
  });
});