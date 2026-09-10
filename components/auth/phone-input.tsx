import { AuthColors } from '@/constants/auth';
import {
  COUNTRY_DIALS,
  DEFAULT_COUNTRY,
  filterCountries,
  nationalDigits,
  type CountryDial,
} from '@/constants/country-codes';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type PhoneInputProps = {
  country: CountryDial;
  onCountryChange: (country: CountryDial) => void;
  value: string;
  onChangeText: (value: string) => void;
  status?: 'idle' | 'ok' | 'error';
};

export function PhoneInput({
  country,
  onCountryChange,
  value,
  onChangeText,
  status = 'idle',
}: PhoneInputProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const countries = useMemo(() => {
    const list = filterCountries(query);
    if (query.trim()) return list;
    return list.filter((item) => item.iso2 !== DEFAULT_COUNTRY.iso2);
  }, [query]);

  function closePicker() {
    setOpen(false);
    setQuery('');
  }

  return (
    <>
      <View
        style={[
          styles.field,
          status === 'error' && styles.fieldError,
          status === 'ok' && styles.fieldOk,
        ]}>
        <Pressable
          onPress={() => setOpen(true)}
          style={styles.codeBtn}
          accessibilityLabel={`Country code ${country.name} +${country.dial}`}>
          <Text style={styles.flag}>{country.flag}</Text>
          <Text style={styles.iso}>{country.iso2}</Text>
          <Text style={styles.dial}>+{country.dial}</Text>
          <Ionicons name="chevron-down" size={14} color={AuthColors.lightMuted} />
        </Pressable>
        <View style={styles.divider} />
        <Ionicons name="call-outline" size={18} color={AuthColors.lightMuted} />
        <TextInput
          value={value}
          onChangeText={(next) => onChangeText(nationalDigits(next))}
          placeholder="Phone number"
          placeholderTextColor={AuthColors.lightMuted}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          selectionColor={AuthColors.primary}
          style={styles.input}
        />
      </View>

      <Modal visible={open} animationType="slide" onRequestClose={closePicker}>
        <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Country code</Text>
            <Pressable onPress={closePicker} hitSlop={8} accessibilityLabel="Close country list">
              <Ionicons name="close" size={24} color={AuthColors.lightText} />
            </Pressable>
          </View>
          <Text style={styles.sheetSub}>Choose from every Worldgist calling code.</Text>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={AuthColors.primary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search country or code"
              placeholderTextColor="#6F6F7C"
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={AuthColors.primary}
              style={styles.searchInput}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear country search">
                <Ionicons name="close-circle" size={18} color="#6F6F7C" />
              </Pressable>
            ) : null}
          </View>
          <FlatList
            data={countries}
            keyExtractor={(item) => item.iso2}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={24}
            windowSize={12}
            ListHeaderComponent={
              query ? null : (
                <CountryRow
                  item={DEFAULT_COUNTRY}
                  selected={country.iso2 === DEFAULT_COUNTRY.iso2}
                  onPress={() => {
                    onCountryChange(DEFAULT_COUNTRY);
                    closePicker();
                  }}
                />
              )
            }
            renderItem={({ item }) => (
              <CountryRow
                item={item}
                selected={item.iso2 === country.iso2}
                onPress={() => {
                  onCountryChange(item);
                  closePicker();
                }}
              />
            )}
            ListEmptyComponent={<Text style={styles.empty}>No country matches that search.</Text>}
            contentContainerStyle={styles.list}
          />
          <Text style={styles.count}>
            {countries.length} of {COUNTRY_DIALS.length} countries
          </Text>
        </SafeAreaView>
      </Modal>
    </>
  );
}

function CountryRow({
  item,
  selected,
  onPress,
}: {
  item: CountryDial;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.rowFlag}>{item.flag}</Text>
      <View style={styles.rowCopy}>
        <Text style={styles.rowName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.rowMeta}>
          {item.iso2} · +{item.dial}
        </Text>
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={20} color={AuthColors.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    width: '100%',
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
    overflow: 'hidden',
  },
  fieldError: {
    borderColor: '#E11D48',
  },
  fieldOk: {
    borderColor: AuthColors.success,
  },
  codeBtn: {
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 4,
  },
  flag: {
    fontSize: 18,
  },
  iso: {
    fontSize: 12,
    fontWeight: '800',
    color: AuthColors.lightMuted,
  },
  dial: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  divider: {
    width: 1,
    height: 22,
    backgroundColor: AuthColors.lightBorder,
    marginRight: 10,
  },
  input: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
    paddingVertical: 0,
    marginLeft: 8,
  },
  sheet: {
    flex: 1,
    backgroundColor: AuthColors.lightBg,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  sheetSub: {
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 12,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  search: {
    marginHorizontal: 20,
    marginBottom: 8,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
    paddingVertical: 12,
  },
  list: {
    paddingHorizontal: 8,
    paddingBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  rowFlag: {
    fontSize: 22,
    width: 32,
    textAlign: 'center',
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowMeta: {
    marginTop: 1,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  pressed: {
    backgroundColor: AuthColors.primarySoft,
  },
  empty: {
    textAlign: 'center',
    color: AuthColors.lightMuted,
    marginTop: 32,
    fontSize: 14,
  },
  count: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
    paddingVertical: 10,
  },
});
