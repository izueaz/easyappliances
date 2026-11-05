/** Product card shared by the public shop, the customer shop and the public home page. */
import { money } from '@core/time';
import type { Product } from '@shared/types';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { productImg } from '../../data/domain';
import type { WithId } from '../../data/live';
import { Card, Pill, Row, Small } from '../../ui/kit';
import { colors, font, radius } from '../../ui/theme';

export default function ProductCard({ p, onPress }: { p: WithId<Product>; onPress: () => void }) {
  const img = productImg(p);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${money(p.price)}${p.stock < 1 ? ', sold out' : ''}`} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Card>
        {img ? <Image source={{ uri: img }} style={st.img} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={st.img} />}
        <Row style={{ justifyContent: 'space-between' }}>
          <Pill label={p.condition === 'new' ? 'New' : 'Certified refurbished'} tone={p.condition === 'new' ? 'info' : 'plain'} />
          {p.stock < 1 ? <Pill label="Sold out" tone="bad" /> : p.stock <= 3 ? <Pill label={`Only ${p.stock} left`} tone="warn" /> : null}
        </Row>
        <Text style={st.name}>{p.name}</Text>
        <Small>{p.brand} · ★ {p.rating} ({p.reviews})</Small>
        <Row style={{ alignItems: 'baseline' }}>
          <Text style={st.price}>{money(p.price)}</Text>
          {p.rrp > p.price && <Text style={st.rrp}>{money(p.rrp)}</Text>}
        </Row>
      </Card>
    </Pressable>
  );
}

const st = StyleSheet.create({
  img: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.control, backgroundColor: colors.extraLight },
  name: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  price: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
  rrp: { fontFamily: font.regular, fontSize: 14, color: colors.ink2, textDecorationLine: 'line-through' },
});
