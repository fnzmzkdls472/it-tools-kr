// 이 휴대폰에 저장된 차와 운행
import { openStore } from '../core/store.js';
import { clean, drop, empty, put } from './model.js';

export const store = openStore({
  key: 'too-liz.vehicle',
  version: 1,
  guide: 'too-liz.com 휴대폰 차량 운행일지에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/vehicle-log 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const tripOf = id => store.data.trips.find(one => one.id === id);
export const carOf = id => store.data.cars.find(one => one.id === id);

// 하나를 고쳐도 이어지는 운행이 함께 바뀔 수 있어서, 되돌릴 때는 운행을 통째로 되돌린다
function swap({ trips, moved }) {
  const old = store.data.trips;
  store.change(data => (data.trips = trips));
  return { moved, undo: () => store.change(data => (data.trips = old)) };
}
export const putTrip = trip => swap(put(store.data.trips, trip));
export const dropTrip = id => swap(drop(store.data.trips, id));

export function putCar(car) {
  const { cars } = store.data;
  const known = cars.some(({ id }) => id === car.id);
  store.change(data => (data.cars = known ? cars.map(one => (one.id === car.id ? car : one)) : [...cars, car]));
}
// 차와 그 차의 운행을 함께 지운다. 돌려주는 것은 되돌리는 함수
export function dropCar(id) {
  const { cars, trips } = store.data;
  const set = some => store.change(data => Object.assign(data, some));
  set({ cars: cars.filter(one => one.id !== id), trips: trips.filter(({ car }) => car !== id) });
  return () => set({ cars, trips });
}
