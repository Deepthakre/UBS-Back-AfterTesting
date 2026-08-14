import { Expo, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { UserModel } from '../models/user.model';
import { logger } from '../config/logger';

const expo = new Expo();

interface SendPushParams {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const sendPushToUser = async ({ userId, title, body, data }: SendPushParams): Promise<void> => {
  const user = await UserModel.findById(userId).select('pushTokens');
  if (!user || user.pushTokens.length === 0) return;

  const validTokens = user.pushTokens.filter((token) => Expo.isExpoPushToken(token));
  if (validTokens.length === 0) return;

  const messages: ExpoPushMessage[] = validTokens.map((token) => ({
    to: token,
    sound: 'default',
    title,
    body,
    data: data ?? {},
  }));

  const chunks = expo.chunkPushNotifications(messages);
  const invalidTokens: string[] = [];

  for (const chunk of chunks) {
    try {
      const tickets: ExpoPushTicket[] = await expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          invalidTokens.push(chunk[i].to as string);
        }
      });
    } catch (error) {
      logger.error(`Failed to send push notification chunk: ${error}`);
    }
  }

  if (invalidTokens.length > 0) {
    await UserModel.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: invalidTokens } } });
  }
};

export const sendPushToUsers = async (
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> => {
  await Promise.all(userIds.map((userId) => sendPushToUser({ userId, title, body, data })));
};

export const registerPushToken = async (userId: string, token: string): Promise<void> => {
  if (!Expo.isExpoPushToken(token)) return;
  await UserModel.updateOne({ _id: userId }, { $addToSet: { pushTokens: token } });
};

export const unregisterPushToken = async (userId: string, token: string): Promise<void> => {
  await UserModel.updateOne({ _id: userId }, { $pull: { pushTokens: token } });
};
