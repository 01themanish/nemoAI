import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Chip, Loading, Sheet, shadow } from '@/components/ui';
import { confirm } from '@/components/ui/Confirm';
import { Mascot, TypingDots } from '@/components/Mascot';
import { colors } from '@/constants/theme';
import { useChat, useChats, useDeleteChat } from '@/hooks/queries';
import { api, errorMessage } from '@/services/api';
import { formatShortDate } from '@/utils/format';

interface Msg { id: string; role: 'user' | 'model'; content: string }

const SUGGESTIONS = [
  'How much money do I have left this month?',
  'Where am I spending the most?',
  'How much should I save?',
  'Can I afford a purchase of ₹5,000?',
  'Which expenses can I reduce?',
  'How much did I spend on food?',
  'Am I staying within my budget?',
  'What are my upcoming financial commitments?',
];

export default function Nemo() {
  const qc = useQueryClient();
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);

  const chats = useChats();
  const loaded = useChat(chatId);
  const deleteChat = useDeleteChat();

  // When an old chat is opened, show its saved messages.
  useEffect(() => {
    if (loaded.data?.chat && loaded.data.chat.id === chatId && !sending) {
      setMessages(loaded.data.chat.messages.map((m) => ({ id: m.id, role: m.role, content: m.content })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded.data, chatId]);

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages, sending]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || sending) return;
    setError('');
    setInput('');
    const mine: Msg = { id: `local-${Date.now()}`, role: 'user', content: msg };
    setMessages((m) => [...m, mine]);
    setSending(true);
    try {
      const res = await api.post<{ chatId: string; title: string; reply: string }>('/chats/message', { ...(chatId ? { chatId } : {}), message: msg });
      setMessages((m) => [...m, { id: `reply-${Date.now()}`, role: 'model', content: res.reply }]);
      if (!chatId) setChatId(res.chatId);
      qc.setQueryData(['chat', res.chatId], undefined);
      qc.invalidateQueries({ queryKey: ['chats'] });
    } catch (e) {
      // Nothing was saved on the server, so take the message back out and give the text back to the user.
      setMessages((m) => m.filter((x) => x.id !== mine.id));
      setInput(msg);
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const newChat = () => { setChatId(null); setMessages([]); setError(''); setHistoryOpen(false); };
  const openChat = (id: string) => { setChatId(id); setMessages([]); setError(''); setHistoryOpen(false); };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top']}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}>
        <View className="flex-row items-center justify-between px-5 pb-2 pt-4">
          <View className="flex-row items-center">
            <Mascot size={40} mood={sending ? 'thinking' : 'happy'} animate={sending} />
            <View className="ml-3">
              <Text className="font-bold text-xl text-ink">Nemo</Text>
              <Text className="font-sans text-xs text-ink-mute">Your money companion</Text>
            </View>
          </View>
          <View className="flex-row gap-2">
            <Pressable onPress={() => setHistoryOpen(true)} accessibilityLabel="Past chats" className="h-10 w-10 items-center justify-center rounded-full bg-white"><Ionicons name="time-outline" size={20} color={colors.ink} /></Pressable>
            <Pressable onPress={newChat} accessibilityLabel="New chat" className="h-10 w-10 items-center justify-center rounded-full bg-brand"><Ionicons name="create-outline" size={20} color="#fff" /></Pressable>
          </View>
        </View>

        {chatId && loaded.isLoading ? <Loading label="Opening chat…" /> : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 20, paddingBottom: 12, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View className="items-center pt-4">
                <Mascot size={110} mood="happy" />
                <Text className="mt-3 text-center font-bold text-xl text-ink">Hi, I am Nemo!</Text>
                <Text className="mb-5 mt-1 px-4 text-center font-sans text-sm leading-5 text-ink-soft">Ask me about your spending, budgets or savings. I use your real numbers, and I am not a certified financial advisor.</Text>
                <View className="w-full flex-row flex-wrap">{SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}</View>
              </View>
            }
            renderItem={({ item }) => (
              <View className={`mb-3 flex-row ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {item.role === 'model' ? <View className="mr-2 mt-1"><Mascot size={30} animate={false} /></View> : null}
                <View style={item.role === 'model' ? shadow : undefined} className={`max-w-[82%] rounded-3xl px-4 py-3 ${item.role === 'user' ? 'rounded-br-lg bg-brand' : 'rounded-bl-lg bg-white'}`}>
                  <Text selectable className={`font-sans text-base leading-6 ${item.role === 'user' ? 'text-white' : 'text-ink'}`}>{item.content}</Text>
                </View>
              </View>
            )}
            ListFooterComponent={sending ? (
              <View className="flex-row items-center"><View className="mr-2"><Mascot size={30} mood="thinking" /></View><View style={shadow} className="rounded-3xl rounded-bl-lg bg-white px-4"><TypingDots /></View></View>
            ) : null}
          />
        )}

        {error ? <View className="px-5"><Banner tone="error" text={error} /></View> : null}
        <View className="flex-row items-end border-t border-line bg-white px-4 pb-3 pt-3">
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Nemo anything about your money"
            placeholderTextColor={colors.inkMute}
            multiline
            maxLength={2000}
            accessibilityLabel="Message to Nemo"
            className="mr-3 max-h-28 flex-1 rounded-3xl bg-canvas px-4 py-3 font-sans text-base text-ink"
          />
          <Pressable onPress={() => send(input)} disabled={!input.trim() || sending} accessibilityLabel="Send message" className={`h-12 w-12 items-center justify-center rounded-full bg-brand ${!input.trim() || sending ? 'opacity-40' : ''}`}>
            <Ionicons name="arrow-up" size={22} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Sheet visible={historyOpen} onClose={() => setHistoryOpen(false)} title="Your chats">
        {chats.isLoading ? <Loading /> : (chats.data?.items ?? []).length === 0 ? (
          <Text className="py-6 text-center font-sans text-sm text-ink-soft">No saved chats yet. Ask Nemo something to get started.</Text>
        ) : (
          chats.data!.items.map((c) => (
            <View key={c.id} className={`mb-2 flex-row items-center rounded-2xl p-3 ${c.id === chatId ? 'bg-brand-soft' : 'bg-white'}`}>
              <Pressable onPress={() => openChat(c.id)} className="flex-1" accessibilityLabel={`Open chat ${c.title}`}>
                <Text className="font-medium text-base text-ink" numberOfLines={1}>{c.title}</Text>
                <Text className="font-sans text-xs text-ink-mute">{formatShortDate(c.updatedAt)}</Text>
              </Pressable>
              <Pressable hitSlop={10} accessibilityLabel="Delete chat" onPress={() => confirm('Delete this chat?', 'The conversation will be removed for good.', 'Delete', () => deleteChat.mutate(c.id, { onSuccess: () => { if (c.id === chatId) newChat(); } }))}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          ))
        )}
      </Sheet>
    </SafeAreaView>
  );
}
