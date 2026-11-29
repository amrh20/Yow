import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { io, Socket } from 'socket.io-client';

import { environment } from '../../../environments/environment';

export interface OrderStatusUpdatedEvent {
  orderId: string;
  orderNumber: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly socket: Socket = io(environment.apiUrl, {
    autoConnect: true,
  });

  onOrderStatusUpdated(): Observable<OrderStatusUpdatedEvent> {
    return new Observable((subscriber) => {
      const handler = (payload: OrderStatusUpdatedEvent) => subscriber.next(payload);
      this.socket.on('orderStatusUpdated', handler);
      return () => this.socket.off('orderStatusUpdated', handler);
    });
  }
}