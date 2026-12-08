import unittest
from tools.inspect_ffx import compare, inspect


def chunk(tag, data):
    return tag + len(data).to_bytes(4, 'big') + data + (b'\0' if len(data) % 2 else b'')


class InspectTest(unittest.TestCase):
    def test_nested_chunks_and_odd_padding(self):
        body = b'tdb4' + chunk(b'LIST', b'tdgp' + chunk(b'tdmn', b'ADBE Test')) + chunk(b'name', b'Hello')
        result = inspect(chunk(b'RIFX', body))
        self.assertEqual(result['warnings'], [])
        self.assertEqual(result['form'], 'tdb4')
        self.assertEqual([x['id'] for x in result['chunks']], ['LIST', 'tdmn', 'name'])
        self.assertEqual(result['chunks'][1]['parent_offset'], 12)
        self.assertIn('ADBE Test', [x['text'] for x in result['candidate_strings']])

    def test_malformed_chunk_is_not_decoded_as_value(self):
        data = b'tdb4' + b'tdb4\xff\xff\xff\xff' + 'Offset'.encode('utf-16-be')
        result = inspect(chunk(b'RIFX', data))
        self.assertIn('exceeds parent bounds', result['warnings'][0])
        self.assertEqual(result['chunks'], [])
        self.assertIn('Offset', [x['text'] for x in result['candidate_strings']])

    def test_compare_is_measured_in_aligned_offsets(self):
        self.assertEqual(compare(b'abcdyz', b'axzdy'), {
            'same_size': False, 'identical': False, 'differing_aligned_ranges': [[1, 3]], 'unpaired_tail_bytes': 1})
        self.assertTrue(compare(b'a', b'a')['identical'])
        self.assertFalse(compare(b'a', b'b')['identical'])
