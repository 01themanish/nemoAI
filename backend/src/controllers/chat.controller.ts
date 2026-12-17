import { Request, Response } from 'express';
import * as ai from '../services/ai.service';

export const list = async (req: Request, res: Response) => res.json({ items: await ai.listChats(req.userId) });
export const get = async (req: Request, res: Response) => res.json({ chat: await ai.getChat(req.userId, String(req.params.id)) });
export const remove = async (req: Request, res: Response) => {
  await ai.deleteChat(req.userId, String(req.params.id));
  res.json({ message: 'Deleted' });
};
export const send = async (req: Request, res: Response) => res.json(await ai.sendMessage(req.userId, req.body));
